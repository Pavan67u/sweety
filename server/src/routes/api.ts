import { Router } from 'express';
import * as controller from '../controllers/api.js';
import { authenticate } from '../middleware/auth.js';

export const api = Router();
api.get('/meta', controller.metadata);
api.post('/auth/signup', controller.signup);
api.post('/auth/login', controller.login);
api.use(['/readings', '/reports'], authenticate);
api
  .route('/readings')
  .get(controller.listReadings)
  .post(controller.createReading);
api
  .route('/readings/:id')
  .get(controller.getReading)
  .put(controller.updateReading)
  .delete(controller.deleteReading);
api.get('/reports/daily', controller.getReport('daily'));
api.get('/reports/month-to-date', controller.getReport('month-to-date'));
api.get('/reports/monthly', controller.getReport('monthly'));
