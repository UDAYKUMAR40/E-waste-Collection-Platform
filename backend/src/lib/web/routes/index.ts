// Registers every frontend-facing endpoint. Order matters only where two paths have the same length
// (e.g. /reports/dashboard must be registered before /reports/:type).
import './auth';
import './notifications';
import './pickups';
import './epr';
import './organizations';
import './admin';
import './reports';
