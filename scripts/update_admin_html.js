const fs = require('fs');

const files = [
  'miniapp/public/admin/index.html',
  'backend/public/admin/index.html',
  'backend/public/app/admin/index.html'
];

files.forEach(file => {
  if (fs.existsSync(file)) {
    let content = fs.readFileSync(file, 'utf8');
    const oldOptions = /<select id="broadcastAudience"[^>]*>[\s\S]*?<\/select>/;
    const newOptions = `<select id="broadcastAudience" class="form-input" onchange="toggleSpecificTgId(this.value)">
              <option value="all" selected>🌍 All Active Registered Users (Direct DMs Only)</option>
              <option value="single">🎯 Test Single Telegram ID</option>
            </select>`;
    content = content.replace(oldOptions, newOptions);
    fs.writeFileSync(file, content, 'utf8');
    console.log('Updated ' + file);
  }
});
