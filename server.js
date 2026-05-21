const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const session = require('express-session');
const path = require('path');

const app = express();

// Подключение к базе данных MongoDB
mongoose.connect('mongodb://127.0.0.1:27017/kursachDB')
  .then(() => console.log('База данных успешно подключена!'))
  .catch(err => console.error('Ошибка подключения к базе:', err));

// Схема Пользователей
const UserSchema = new mongoose.Schema({
    username: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true }
});
const User = mongoose.model('User', UserSchema);

// Схема Заявок на ремонт
const OrderSchema = new mongoose.Schema({
    username: String,
    email: String,
    description: String,
    date: { type: Date, default: Date.now }
});
const Order = mongoose.model('Order', OrderSchema);

// Настройки сессий (чтобы сервер помнил пользователя)
app.use(session({
    secret: 'super-secret-key',
    resave: false,
    saveUninitialized: true
}));

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Эндпоинт для проверки статуса: вошел ли пользователь?
app.get('/api/check-auth', (req, res) => {
    if (req.session.user) {
        res.json({ loggedIn: true, user: req.session.user });
    } else {
        res.json({ loggedIn: false });
    }
});

// Авторизация (Вход в существующий аккаунт)
app.post('/login', async (req, res) => {
    try {
        // Ищем пользователя в базе по email
        const user = await User.findOne({ email: req.body.email });
        
        // Если нашли и пароль совпал (проверяем простым текстом)
        if (user && user.password === req.body.password) {
            req.session.user = { username: user.username, email: user.email };
            return res.redirect('/account.html'); // Перекидываем в личный кабинет
        } else {
            return res.status(400).send('<h1>Ошибка! Неверный email или пароль.</h1><a href="/">Назад</a>');
        }
    } catch (error) {
        res.status(500).send('Ошибка сервера при попытке входа.');
    }
});

// Регистрация
app.post('/register', async (req, res) => {
    try {
        const newUser = new User({
            username: req.body.username,
            email: req.body.email,
            password: req.body.password
        });
        await newUser.save();
        
        // Автоматически сохраняем пользователя в сессию после регистрации
        req.session.user = { username: newUser.username, email: newUser.email };
        res.redirect('/account.html'); // Перенаправляем в личный кабинет
    } catch (error) {
        res.status(400).send('<h1>Ошибка! Возможно, такой email уже зарегистрирован.</h1><a href="/">Назад</a>');
    }
});

// Отправка заявки на ремонт из личного кабинета
app.post('/send-order', async (req, res) => {
    if (!req.session.user) {
        return res.status(401).send('Сначала нужно войти в аккаунт');
    }
    try {
        const newOrder = new Order({
            username: req.session.user.username,
            email: req.session.user.email,
            description: req.body.description
        });
        await newOrder.save();
        res.send('<h1>Заявка успешно отправлена! Дядя Ваня скоро свяжется с вами.</h1><a href="/account.html">В личный кабинет</a>');
    } catch (error) {
        res.status(500).send('Ошибка при отправке заявки.');
    }
});

// Выход из аккаунта
app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/');
});

app.listen(3000, () => {
    console.log('Сервер запущен! http://localhost:3000');
});
