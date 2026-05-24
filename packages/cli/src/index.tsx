import { createRoot } from '@opentui/react';
import { RouterProvider } from 'react-router';
import { createCliRenderer } from '@opentui/core';

import { router } from './routes';

function App() {
  return <RouterProvider router={router} />;
}

const renderer = await createCliRenderer({
  targetFps: 60,
  exitOnCtrlC: false,
});
createRoot(renderer).render(<App />);
