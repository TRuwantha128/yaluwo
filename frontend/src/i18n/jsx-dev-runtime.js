import { Fragment, jsxDEV as j } from 'react/jsx-dev-runtime'
import { local } from './jsx-runtime.js'
export { Fragment }
export const jsxDEV = (type, props, key, isStatic, source, self) => j(type, local(type, props), key, isStatic, source, self)
