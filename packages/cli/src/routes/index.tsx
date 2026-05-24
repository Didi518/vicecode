import { createMemoryRouter } from 'react-router';

import { Home } from '../screens/home';
import { Session } from '../screens/session';
import { NewSession } from '../screens/new-session';
import { RootLayout } from '../layouts/root-layout';

export const router = createMemoryRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'sessions/new', element: <NewSession /> },
      { path: 'sessions/:id', element: <Session /> },
    ],
  },
]);
