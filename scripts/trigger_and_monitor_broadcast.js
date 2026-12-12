const https = require('https');

function postJSON(url, data, token) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const body = JSON.stringify(data);
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body)
    };
    if (token) headers['Authorization'] = 'Bearer ' + token;
    const req = https.request({
      hostname: u.hostname,
      path: u.pathname + (u.search || ''),
      method: 'POST',
      headers: headers
    }, res => {
      let b = '';
      res.on('data', d => b += d);
      res.on('end', () => {
        try { resolve(JSON.parse(b)); } catch (e) { resolve({ raw: b }); }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function getJSON(url, token) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const headers = {};
    if (token) headers['Authorization'] = 'Bearer ' + token;
    const req = https.request({
      hostname: u.hostname,
      path: u.pathname + (u.search || ''),
      method: 'GET',
      headers: headers
    }, res => {
      let b = '';
      res.on('data', d => b += d);
      res.on('end', () => {
        try { resolve(JSON.parse(b)); } catch (e) { resolve({ raw: b }); }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  console.log('1. Authenticating with Admin API...');
  const loginRes = await postJSON('https://hashbee1.onrender.com/api/admin/login', {
    identifier: 'meela',
    password: 'meela'
  });

  if (!loginRes || !loginRes.token) {
    console.error('Failed to log in:', loginRes);
    return;
  }
  const token = loginRes.token;
  console.log('✅ Logged in successfully!');

  // Check current status
  const initialStatus = await getJSON('https://hashbee1.onrender.com/api/admin/broadcast/status', token);
  if (initialStatus.is_running) {
    console.log('⚠️ A broadcast is already currently running!');
  } else {
    console.log('\n2. Triggering Broadcast to all users...');
    const broadcastPayload = {
      audience: 'all', // direct private DMs only
      message: `🔥 *VAULT HEIST CRACKED!* 💰\n\nBullion smelting is now LIVE in the Cyber Vault! Convert your mined Gold Ore directly into real USD / TON / USDT balance.\n\n⚡ Tap below to smelt your bullion and initiate instant zero-fee cashouts!`,
      button_text: '🔥 Smelt My Bullion',
      button_url: 'https://miniapp-five-topaz.vercel.app'
    };

    const startRes = await postJSON('https://hashbee1.onrender.com/api/admin/broadcast', broadcastPayload, token);
    console.log('Broadcast Trigger Response:', JSON.stringify(startRes));
  }

  // Poll progress until complete
  console.log('\n3. Tracking Live Broadcast Progress...\n');
  let isDone = false;
  let lastReport = '';

  while (!isDone) {
    await sleep(4000);
    const status = await getJSON('https://hashbee1.onrender.com/api/admin/broadcast/status', token);
    const report = `[${new Date().toLocaleTimeString()}] Progress: ${status.percent || 0}% | Sent: ${status.sent || 0} | Failed: ${status.failed || 0} | Done: ${status.done || 0}/${status.total || 0} | Status: ${status.is_running ? 'RUNNING' : 'FINISHED'}`;

    if (report !== lastReport) {
      console.log(report);
      lastReport = report;
    }

    if (!status.is_running && (status.done > 0 || status.total > 0)) {
      console.log('\n========================================');
      console.log('🎉 BROADCAST COMPLETED!');
      console.log(`Summary: ${status.message}`);
      console.log(`Total Recipients: ${status.total}`);
      console.log(`Successfully Sent: ${status.sent}`);
      console.log(`Failed (deactivated/blocked): ${status.failed}`);
      console.log('========================================');
      isDone = true;
    }
  }
}

main().catch(console.error);
