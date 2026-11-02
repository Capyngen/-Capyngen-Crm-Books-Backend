"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const itemController_1 = require("../../inventory/controllers/itemController");
const router = (0, express_1.Router)();
// Sub-routes declared before /:id parameter to avoid CastError
router.get('/item-groups', (req, res) => res.status(200).json({ success: true, count: 0, data: [] }));
router.get('/composite-items', (req, res) => res.status(200).json({ success: true, count: 0, data: [] }));
router.get('/price-lists', (req, res) => res.status(200).json({ success: true, count: 0, data: [] }));
router.get('/preferences', (req, res) => res.status(200).json({ success: true, count: 0, data: {} }));
router.get('/reorder-items', (req, res) => res.status(200).json({ success: true, count: 0, data: [] }));
router.route('/')
    .get(itemController_1.getItems)
    .post(itemController_1.createItem);
router.get('/:id/movements', itemController_1.getItemMovements);
router.get('/:id/transactions', itemController_1.getItemTransactions);
router.get('/:id/activity', itemController_1.getItemActivity);
router.get('/:id/timeline', itemController_1.getItemActivity);
router.get('/:id/history', itemController_1.getItemActivity);
router.post('/:id/assemble', itemController_1.assembleKit);
router.route('/:id')
    .get(itemController_1.getItemById)
    .put(itemController_1.updateItem)
    .delete(itemController_1.deleteItem);
exports.default = router;
