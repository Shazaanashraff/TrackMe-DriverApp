// Thin re-export so hooks and AuthContext can import `api` from '../services/api'.
// All logic lives in src/services/api/ (transport + one file per domain).
export { default } from './api/index';
