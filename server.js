const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = 3000;

app.use(express.json());

const db = path.join(__dirname, 'data', 'users.json');
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'VPU22-ChangeMe';

if (!fs.existsSync(db)) {
  fs.writeFileSync(db, '[]');
}

function getUsers() {
  return JSON.parse(fs.readFileSync(db, 'utf8'));
}

function saveUsers(users) {
  fs.writeFileSync(db, JSON.stringify(users, null, 2));
}

const tokens = new Set();const winnersFile = path.join(__dirname, 'data', 'winners.json');

if (!fs.existsSync(winnersFile)) {
  fs.writeFileSync(winnersFile, '[]');
}

function getWinners() {
  return JSON.parse(fs.readFileSync(winnersFile, 'utf8'));
}

function saveWinners(data) {
  fs.writeFileSync(winnersFile, JSON.stringify(data, null, 2));
}

app.use('/user', express.static(path.join(__dirname, 'public/user')));
app.use('/admin', express.static(path.join(__dirname, 'public/admin')));

app.post('/api/register', (req, res) => {
  const username = String(req.body.username || '').trim();
  const wish = String(req.body.wish || '').trim();

  if (!/^@[a-zA-Z0-9_]{5,32}$/.test(username)) {
    return res.status(400).json({error:'Невірний username'});
  }

  const users = getUsers();

  if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
    return res.status(409).json({error:'Ви вже зареєстровані'});
  }

  users.push({
    username,
    wish,
    date: new Date().toISOString()
  });

  saveUsers(users);
  res.json({success:true});
});

app.post('/api/admin/login', (req, res) => {
  if (req.body.password !== ADMIN_PASSWORD) {
    return res.status(401).json({error:'Невірний пароль'});
  }

  const token = crypto.randomBytes(32).toString('hex');
  tokens.add(token);

  res.json({success:true, token});
});

function adminOnly(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');

  if (!token || !tokens.has(token)) {
    return res.status(401).json({error:'Доступ заборонено'});
  }

  next();
}
app.get('/api/admin/winners', adminOnly, (req, res) => {
  res.json(getWinners());
});

app.post('/api/admin/spin', adminOnly, (req, res) => {
  const users = getUsers();
  const winners = getWinners();

  if (winners.length >= 5) {
    return res.status(400).json({
      error: 'Усі 5 переможців уже обрані!'
    });
  }

  const available = users.filter(user =>
    !winners.some(w =>
      w.username.toLowerCase() === user.username.toLowerCase()
    )
  );

  if (available.length === 0) {
    return res.status(400).json({
      error: 'Недостатньо учасників!'
    });
  }

  const selected = available[
    crypto.randomInt(available.length)
  ];

  const result = {
    username: selected.username,
    date: new Date().toISOString()
  };

  winners.push(result);
  saveWinners(winners);

  res.json({
    success: true,
    winner: result,
    remaining: 5 - winners.length
  });
});
app.get('/api/admin/users', adminOnly, (req, res) => {
  res.json(getUsers());
});

app.get('/api/status', (req, res) => {
  res.json({online:true});
});

app.listen(PORT, '0.0.0.0', () => {
  console.log('🎄 Сервер ВПУ | 22 працює!');
  console.log('Порт: ' + PORT);
});
