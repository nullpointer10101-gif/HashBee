const https = require('https');

const RENDER_API_KEY = 'rnd_mNBPRoWdCxKYkZKBFWYUGtYOpufM';
const OWNER_ID = 'tea-dauh929srm7s73c8r4vg';
const SERVICE_ID = 'srv-dauha0ugekts73efbshg';

function fetchLogs(startTime, endTime) {
  return new Promise((resolve) => {
    const url = `https://api.render.com/v1/logs?ownerId=${OWNER_ID}&resource=${SERVICE_ID}&startTime=${encodeURIComponent(startTime)}&endTime=${encodeURIComponent(endTime)}&limit=100`;
    https.get(url, {
      headers: { 'Authorization': 'Bearer ' + RENDER_API_KEY, 'Accept': 'application/json' }
    }, res => {
      let b = '';
      res.on('data', d => b += d);
      res.on('end', () => {
        try {
          const json = JSON.parse(b);
          console.log(`Logs from ${startTime} to ${endTime}: count = ${Array.isArray(json) ? json.length : JSON.stringify(json)}`);
          if (Array.isArray(json) && json.length > 0) {
            console.log('Sample line:', json[0]);
          }
          resolve(json);
        } catch(e) { console.error(b); resolve([]); }
      });
    });
  });
}

async function run() {
  await fetchLogs('2026-10-20T00:00:00Z', '2026-10-26T00:00:00Z');
  await fetchLogs('2026-11-01T00:00:00Z', '2026-11-10T00:00:00Z');
  await fetchLogs('2026-11-11T00:00:00Z', '2026-11-13T00:00:00Z');
}
run();
