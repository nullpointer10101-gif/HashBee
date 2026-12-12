const https = require('https');
const RENDER_API_KEY = 'rnd_mNBPRoWdCxKYkZKBFWYUGtYOpufM';
const SERVICE_ID = 'srv-dauha0ugekts73efbshg';
const DEPLOY_ID = 'dep-dc5hbdq9lscs73fflku0';

function getDeploy() {
  https.get(`https://api.render.com/v1/services/${SERVICE_ID}/deploys/${DEPLOY_ID}`, {
    headers: { 'Authorization': 'Bearer ' + RENDER_API_KEY, 'Accept': 'application/json' }
  }, res => {
    let b = '';
    res.on('data', d => b += d);
    res.on('end', () => console.log('Deploy info:', b));
  });
}

function getEvents() {
  https.get(`https://api.render.com/v1/services/${SERVICE_ID}/events?limit=5`, {
    headers: { 'Authorization': 'Bearer ' + RENDER_API_KEY, 'Accept': 'application/json' }
  }, res => {
    let b = '';
    res.on('data', d => b += d);
    res.on('end', () => console.log('Events:', b));
  });
}

getDeploy();
getEvents();
