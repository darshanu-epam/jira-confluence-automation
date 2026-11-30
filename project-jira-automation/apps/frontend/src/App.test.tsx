import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { PendingPage } from './components/PendingPage';
import { ROUTES } from './routes/routes';
import { App } from './App';

describe('application shell', () => {
  it('lists every planned destination in primary navigation', () => {
    render(<App />);
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    for (const route of ROUTES) {
      expect(nav).toHaveTextContent(route.label);
    }
  });

  it('shows a pending state without metric values on a route shell', async () => {
    window.history.pushState({}, '', '/review');
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Review' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('not implemented yet');
  });

  it('navigates between route shells from the menu', async () => {
    window.history.pushState({}, '', '/');
    render(<App />);
    await userEvent.click(screen.getByRole('link', { name: 'Artifacts' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Artifacts' })).toBeInTheDocument();
  });

  it('keeps the skip link and main landmark for keyboard users', () => {
    window.history.pushState({}, '', '/');
    render(<App />);
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute(
      'href',
      '#main-content',
    );
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
  });

  it('renders the pending page in isolation', () => {
    render(
      <MemoryRouter>
        <PendingPage title="Commentary" />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Commentary' })).toBeInTheDocument();
  });
});
