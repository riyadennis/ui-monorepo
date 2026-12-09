#!/usr/bin/env bash
#
# One-time IAM setup so the GitHub Actions workflows (.github/workflows/build-push.yml
# here, and the equivalent workflows in the identity-server and pbac repos) can push
# images to ECR Public via OIDC — no long-lived AWS keys in GitHub.
#
# Creates:
#   1. A GitHub OIDC identity provider (token.actions.githubusercontent.com)
#   2. An IAM role (github-actions-ecr) that trusts that provider, scoped to the
#      repos in GITHUB_REPOS, with permissions to push to their ECR Public repos.
#
# Run once with an AWS identity that can manage IAM (e.g. an admin profile):
#   ./deploy/aws/setup-github-oidc.sh
#
# Safe to re-run: existing resources are detected and reused/updated.
set -euo pipefail

# ---- Config ----------------------------------------------------------------
ACCOUNT_ID="328411615730"
# owner/repo of every GitHub repo whose Actions runs may assume the role.
GITHUB_REPOS=(
  "riyadennis/ui-monorepo"
  "riyadennis/identity-server"
  "riyadennis/pbac"
)
# Public ECR repositories (public.ecr.aws/riyadennis/<name>) the role may push to.
ECR_REPOS=(ui-monorepo identity-server pbac)
ROLE_NAME="github-actions-ecr"
OIDC_URL="token.actions.githubusercontent.com"
OIDC_ARN="arn:aws:iam::${ACCOUNT_ID}:oidc-provider/${OIDC_URL}"
# ---------------------------------------------------------------------------

echo "==> 1/3  Ensuring GitHub OIDC provider exists"
if aws iam get-open-id-connect-provider --open-id-connect-provider-arn "$OIDC_ARN" >/dev/null 2>&1; then
  echo "    provider already exists: $OIDC_ARN"
else
  aws iam create-open-id-connect-provider \
    --url "https://${OIDC_URL}" \
    --client-id-list "sts.amazonaws.com" \
    --thumbprint-list \
      "6938fd4d98bab03faadb97b34396831e3780aea1" \
      "1c58a3a8518e8759bf075b76b750d4f2df264fcd"
  echo "    created provider: $OIDC_ARN"
fi

echo "==> 2/3  Creating / updating the IAM role trust policy"
# Trust: only GitHub Actions runs from the repos in GITHUB_REPOS may assume the role.
#
# AWS requires a GitHub-OIDC trust policy to constrain `sub` (or
# `job_workflow_ref`) and rejects conditions "scoped to all" — so matching on
# `repository` alone fails with MalformedPolicyDocument. We therefore use BOTH:
#
#   1. StringEquals on `repository` — the exact gate (the claim is always the
#      clean "owner/repo", independent of subject format).
#   2. StringLike on `sub` — to satisfy AWS's mandatory-condition rule. GitHub's
#      immutable-ID subject looks like
#        repo:owner@<ownerID>/repo@<repoID>:ref:refs/heads/main
#      and the legacy one like
#        repo:owner/repo:ref:refs/heads/main
#      The pattern "repo:owner*/name*:*" matches both and pins owner+repo, so
#      it is not "scoped to all". `repository` above remains the tight backstop.
#
# Both conditions are ANDed; a list within one key matches if ANY value matches.
# This trusts any branch/tag from the repos; narrow the `sub` patterns' trailing
# segment (e.g. ":ref:refs/heads/main") to restrict further.

# JSON array of quoted strings from the arguments: "a", "b", "c"
json_list() {
  local out="" item
  for item in "$@"; do
    out="${out:+${out}, }\"${item}\""
  done
  printf '%s' "$out"
}

TRUSTED_REPOS_JSON="$(json_list "${GITHUB_REPOS[@]}")"

# `sub` match patterns, one per repo: "repo:owner*/name*:*" matches both the
# legacy and immutable-ID subject formats (see the note above).
SUB_PATTERNS=()
for repo in "${GITHUB_REPOS[@]}"; do
  SUB_PATTERNS+=("repo:${repo%%/*}*/${repo##*/}*:*")
done
TRUSTED_SUBS_JSON="$(json_list "${SUB_PATTERNS[@]}")"

ECR_REPO_ARNS=()
for repo in "${ECR_REPOS[@]}"; do
  ECR_REPO_ARNS+=("arn:aws:ecr-public::${ACCOUNT_ID}:repository/${repo}")
done
ECR_REPO_ARNS_JSON="$(json_list "${ECR_REPO_ARNS[@]}")"

TRUST_POLICY=$(cat <<JSON
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Federated": "${OIDC_ARN}" },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "${OIDC_URL}:aud": "sts.amazonaws.com",
          "${OIDC_URL}:repository": [ ${TRUSTED_REPOS_JSON} ]
        },
        "StringLike": {
          "${OIDC_URL}:sub": [ ${TRUSTED_SUBS_JSON} ]
        }
      }
    }
  ]
}
JSON
)

if aws iam get-role --role-name "$ROLE_NAME" >/dev/null 2>&1; then
  aws iam update-assume-role-policy --role-name "$ROLE_NAME" \
    --policy-document "$TRUST_POLICY"
  echo "    updated trust policy on existing role: $ROLE_NAME"
else
  aws iam create-role --role-name "$ROLE_NAME" \
    --description "GitHub Actions OIDC role for pushing images to ECR Public" \
    --assume-role-policy-document "$TRUST_POLICY"
  echo "    created role: $ROLE_NAME"
fi

echo "==> 3/3  Attaching ECR Public push permissions"
# GetAuthorizationToken + GetServiceBearerToken are required for `docker login`
# to ECR Public; the rest cover creating repos and pushing image layers, scoped
# to the repos in ECR_REPOS (ECR Public ARNs have no region).
PERMISSIONS_POLICY=$(cat <<JSON
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ECRPublicAuth",
      "Effect": "Allow",
      "Action": [
        "ecr-public:GetAuthorizationToken",
        "sts:GetServiceBearerToken"
      ],
      "Resource": "*"
    },
    {
      "Sid": "ECRPublicDescribe",
      "Effect": "Allow",
      "Action": [
        "ecr-public:DescribeRepositories"
      ],
      "Resource": "*"
    },
    {
      "Sid": "ECRPublicPush",
      "Effect": "Allow",
      "Action": [
        "ecr-public:CreateRepository",
        "ecr-public:BatchCheckLayerAvailability",
        "ecr-public:InitiateLayerUpload",
        "ecr-public:UploadLayerPart",
        "ecr-public:CompleteLayerUpload",
        "ecr-public:PutImage"
      ],
      "Resource": [ ${ECR_REPO_ARNS_JSON} ]
    }
  ]
}
JSON
)

aws iam put-role-policy --role-name "$ROLE_NAME" \
  --policy-name "ecr-public-push" \
  --policy-document "$PERMISSIONS_POLICY"
echo "    attached inline policy: ecr-public-push (${ECR_REPOS[*]})"

echo
echo "Done. Trusted repos: ${GITHUB_REPOS[*]}"
echo "Role ARN for the workflows:"
echo "  arn:aws:iam::${ACCOUNT_ID}:role/${ROLE_NAME}"
