const https = require('https');

const RENDER_API_KEY = 'rnd_mNBPRoWdCxKYkZKBFWYUGtYOpufM';
const OWNER_ID = 'tea-dauh929srm7s73c8r4vg';
const BUILD_ID = 'bld-dc5hbdq9lscs73fflkug';

const url = `https://api.render.com/v1/logs?ownerId=${OWNER_ID}&resource=${BUILD_ID}&limit=50&direction=forward`;
https.get(url, {
  headers: {
    'Authorization': `Bearer ${RENDER_API_KEY}`,
    'Accept': 'application/json'
  }
}, (res) => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => {
    try {
      const data = JSON.parse(body);
      console.log('Build logs count:', data.logs ? data.logs.length : 0);
      if (data.logs) {
        data.logs.forEach(l => console.log(l.message));
      }
    } catch(e) {
      console.log('Error parsing:', body.slice(0, 500));
    }
  });
}).on('error', console.error);
