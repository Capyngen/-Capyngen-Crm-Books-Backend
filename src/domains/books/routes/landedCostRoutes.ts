import express from 'express';
import {
  previewOperationalAdoption, getOperationalChargeOptions, createOperationalCharge, voidOperationalCharge, adoptOperationalAllocation,
  getLandedCosts,
  getLandedCostById,
  createLandedCost,
  applyLandedCost,
  deleteLandedCost, getLandedCostLayers, getLandedCostSources, reverseLandedCostAllocation
} from '../../inventory/controllers/landedCostController';

const router = express.Router({ mergeParams: true });

router.get('/cost-layers', getLandedCostLayers);
router.get('/sources', getLandedCostSources);
router.get('/operational-sources', getOperationalChargeOptions);
router.post('/operational-sources', createOperationalCharge);
router.post('/operational-sources/:id/void', voidOperationalCharge);
router.get('/:id/adoption-preview', previewOperationalAdoption);
router.post('/:id/adopt-accounting', adoptOperationalAllocation);
router.post('/:id/reverse', reverseLandedCostAllocation);

router.route('/')
  .get(getLandedCosts)
  .post(createLandedCost);

router.route('/:id')
  .get(getLandedCostById)
  .delete(deleteLandedCost);

router.post('/:id/apply', applyLandedCost);

export default router;
