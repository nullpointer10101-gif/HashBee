const https = require('https');

function postJSON(url, data) {
  return new Promise((resolve) => {
    const u = new URL(url);
    const body = JSON.stringify(data);
    const req = https.request({
      hostname: u.hostname,
      path: u.pathname,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
    }, res => {
      let b = '';
      res.on('data', d => b += d);
      res.on('end', () => {
        try { resolve(JSON.parse(b)); } catch(e) { resolve(null); }
      });
    });
    req.on('error', () => resolve(null));
    req.write(body);
    req.end();
  });
}

function getJSON(url, token) {
  return new Promise((resolve) => {
    const u = new URL(url);
    const req = https.request({
      hostname: u.hostname,
      path: u.pathname,
      method: 'GET',
      headers: { 'Authorization': 'Bearer ' + token }
    }, res => {
      let b = '';
      res.on('data', d => b += d);
      res.on('end', () => {
        try { resolve(JSON.parse(b)); } catch(e) { resolve(null); }
      });
    });
    req.on('error', () => resolve(null));
    req.end();
  });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function run() {
  let token = null;
  while (!token) {
    const res = await postJSON('https://hashbee1.onrender.com/api/admin/login', { identifier: 'meela', password: 'meela' });
    if (res && res.token) token = res.token;
    else await sleep(2000);
  }

  while (true) {
    const status = await getJSON('https://hashbee1.onrender.com/api/admin/broadcast/status', token);
    if (status) {
      const now = new Date().toLocaleTimeString();
      console.log(`[${now}] Done: ${status.done || 0}/${status.total || 0} (${status.percent || 0}%) | Sent: ${status.sent || 0} | Failed: ${status.failed || 0} | Running: ${status.is_running}`);
      if (!status.is_running && status.done > 0) {
        console.log(`\n🎉 BROADCAST FINISHED COMPLETELY: ${status.message}`);
        break;
      }
    }
    await sleep(6000);
  }
}

run();
