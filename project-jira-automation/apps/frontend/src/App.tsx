import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { PendingPage } from './components/PendingPage';
import { GenerateReport } from './features/report/GenerateReport';
import { RunList } from './features/report/RunList';
import { ROUTES } from './routes/routes';

const screenFor = (path: string, label: string) => {
  if (path === '/') return <RunList />;
  if (path === '/generate') return <GenerateReport />;
  return <PendingPage title={label} />;
};

export const App = () => (
  <BrowserRouter>
    <a className="skip-link" href="#main-content">
      Skip to main content
    </a>
    <header>
      <nav aria-label="Primary">
        <ul>
          {ROUTES.map((route) => (
            <li key={route.path}>
              <NavLink to={route.path} end>
                {route.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
    <main id="main-content" tabIndex={-1}>
      <Routes>
        {ROUTES.map((route) => (
          <Route key={route.path} path={route.path} element={screenFor(route.path, route.label)} />
        ))}
      </Routes>
    </main>
  </BrowserRouter>
);
