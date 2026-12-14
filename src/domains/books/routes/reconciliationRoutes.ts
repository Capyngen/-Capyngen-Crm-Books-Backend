import express from 'express';
import {
  getReconciliationFeeds, getReconciliationOptions,
  confirmMatch,
  unmatchFeed,
  autoReconcile
} from '../controllers/reconciliationController';

const router = express.Router();

router.get('/', getReconciliationFeeds);
router.get('/feeds', getReconciliationFeeds);
router.get('/options', getReconciliationOptions);
router.post('/feeds/:feedId/confirm', confirmMatch);
router.post('/feeds/:feedId/unmatch', unmatchFeed);
router.post('/auto-reconcile', autoReconcile);

export default router;
