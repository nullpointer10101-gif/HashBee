const https = require('https');

const RENDER_API_KEY = 'rnd_mNBPRoWdCxKYkZKBFWYUGtYOpufM';
const SERVICE_ID = 'srv-dauha0ugekts73efbshg';

function fetchRecentLogs() {
  const url = `https://api.render.com/v1/services/${SERVICE_ID}/logs?limit=50`;
  https.get(url, {
    headers: {
      'Authorization': `Bearer ${RENDER_API_KEY}`,
      'Accept': 'application/json'
    }
  }, (res) => {
    let body = '';
    res.on('data', chunk => body += chunk);
    res.on('end', () => {
      console.log('Logs response:', body.slice(0, 1000));
    });
  }).on('error', console.error);
}

fetchRecentLogs();
