import express from 'express';
import { 
  getPackages, 
  getPackageById, 
  createPackage, 
  updatePackage, 
  deletePackage, getPackagePickOptions, packageCustodyAction
} from '../../inventory/controllers/packageController';

const router = express.Router({ mergeParams: true });

router.route('/')
  .get(getPackages)
  .post(createPackage);

router.get('/pick-options', getPackagePickOptions);
router.post('/:id/pick', packageCustodyAction('pick'));
router.post('/:id/pack', packageCustodyAction('pack'));
router.post('/:id/cancel', packageCustodyAction('cancel'));

router.route('/:id')
  .get(getPackageById)
  .put(updatePackage)
  .delete(deletePackage);

export default router;
