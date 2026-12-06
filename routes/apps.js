const express = require('express');
const router = express.Router();

// middleware
const { auth, requireAuth, upload } = require('../middleware');
const getKumaStatuses = require('../controllers/apps/getKumaStatuses');
const kumaSettings = require('../controllers/apps/kumaSettings');

const {
  createApp,
  getAllApps,
  getSingleApp,
  updateApp,
  deleteApp,
  reorderApps,
} = require('../controllers/apps');

router
  .route('/')
  .post(auth, requireAuth, upload.appIcons, createApp)
  .get(auth, getAllApps);

router.get('/kuma-status', auth, getKumaStatuses);
router.route('/kuma-settings')
  .all(auth, requireAuth)
  .get(kumaSettings.get)
  .put(kumaSettings.update);
router.post('/kuma-settings/test', auth, requireAuth, kumaSettings.test);

router
  .route('/:id')
  .get(auth, getSingleApp)
  .put(auth, requireAuth, upload.appIcons, updateApp)
  .delete(auth, requireAuth, deleteApp);

router.route('/0/reorder').put(auth, requireAuth, reorderApps);

module.exports = router;
