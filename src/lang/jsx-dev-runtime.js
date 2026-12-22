import * as react from 'react/jsx-dev-runtime'
import translateProps from './translateProps'

// The same as jsx-runtime.js, for npm run dev.
export const Fragment = react.Fragment
export const jsxDEV = (type, props, ...rest) => react.jsxDEV(type, translateProps(type, props), ...rest)
