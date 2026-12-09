import { Link } from 'react-router-dom';
import { posts } from '../content';
import { colors, fontSize, radii } from '../theme';

export function Blog() {
  return (
    <div>
      <h1 style={{ fontSize: fontSize.h1, marginTop: 0 }}>Blog</h1>
      <div style={{ display: 'grid', gap: '1rem' }}>
        {posts.map((post) => (
          <Link key={post.slug} to={`/blog/${post.slug}`} style={row}>
            <div>
              <h2 style={{ margin: '0 0 0.25rem', fontSize: fontSize.cardTitle, color: colors.ink }}>{post.title}</h2>
              {post.summary && <p style={{ margin: 0, color: colors.muted }}>{post.summary}</p>}
            </div>
            <time style={{ color: colors.faint, fontSize: fontSize.small, whiteSpace: 'nowrap' }}>
              {new Date(post.date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
            </time>
          </Link>
        ))}
      </div>
    </div>
  );
}

const row: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'baseline',
  gap: '1rem',
  padding: '1rem 1.25rem',
  border: `1px solid ${colors.border}`,
  borderRadius: radii.lg,
  textDecoration: 'none',
};
