import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { App } from './App';
import { ThemeProvider } from './context/ThemeContext';
import { toolsData } from './data/tools';
import { getSeoForRoute, BASE_URL } from './data/seoMetadata';

export function render(url: string) {
  return ReactDOMServer.renderToString(
    <ThemeProvider>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </ThemeProvider>
  );
}

export { toolsData, getSeoForRoute, BASE_URL };
