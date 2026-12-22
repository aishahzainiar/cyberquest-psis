import * as react from 'react/jsx-runtime'
import translateProps from './translateProps'

// React's own runtime, with the texts in the language of the website. See vite.config.js.
export const Fragment = react.Fragment
export const jsx = (type, props, key) => react.jsx(type, translateProps(type, props), key)
export const jsxs = (type, props, key) => react.jsxs(type, translateProps(type, props), key)
