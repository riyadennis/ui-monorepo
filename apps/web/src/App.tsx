import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Layout } from './Layout';
import { Home } from './pages/Home';
import { About } from './pages/About';
import { Projects } from './pages/Projects';
import { Blog } from './pages/Blog';
import { BlogPost } from './pages/BlogPost';
import { Playground } from './pages/Playground';
import { RegoPanel } from './RegoPanel';
import { PbacPanel } from './PbacPanel';
import { UploadPanel } from './UploadPanel';
import { RequireAuth } from './RequireAuth';
import { Login } from './pages/Login';
import { Register } from './pages/Register';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/blog" element={<Blog />} />
        <Route path="/blog/:slug" element={<BlogPost />} />
        <Route
          path="/playground"
          element={
            <RequireAuth>
              <Outlet />
            </RequireAuth>
          }
        >
          <Route index element={<Playground />} />
          <Route path="rego" element={<RegoPanel />} />
          <Route path="pbac" element={<PbacPanel />} />
          <Route path="upload" element={<UploadPanel />} />
        </Route>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Legacy redirects */}
        <Route path="/rego" element={<Navigate to="/playground/rego" replace />} />
        <Route path="/pbac" element={<Navigate to="/playground/pbac" replace />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
