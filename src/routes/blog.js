const express = require('express');
const { db } = require('../db');
const router = express.Router();

const PER_PAGE = 9;
const pageNo = (q) => Math.max(parseInt(q.page, 10) || 1, 1);
const base = `SELECT p.id, p.title, p.slug, p.excerpt, p.cover_image, p.created_at,
  c.name AS category_name, c.slug AS category_slug
  FROM posts p LEFT JOIN categories c ON c.id = p.category_id`;

function list(where, args, page) {
  const total = db.prepare(`SELECT COUNT(*) n FROM posts p ${where}`).get(...args).n;
  const posts = db.prepare(`${base} ${where} ORDER BY p.created_at DESC, p.id DESC LIMIT ? OFFSET ?`)
    .all(...args, PER_PAGE, (page - 1) * PER_PAGE);
  return { posts, pages: Math.max(Math.ceil(total / PER_PAGE), 1), total };
}
const cats = () => db.prepare(`SELECT c.name, c.slug, COUNT(p.id) n FROM categories c
  JOIN posts p ON p.category_id=c.id AND p.status='published' GROUP BY c.id ORDER BY c.name`).all();

router.get('/', (req, res) => {
  const page = pageNo(req.query);
  const r = list("WHERE p.status='published'", [], page);
  res.render('blog/home', { title: res.locals.site.name, description: res.locals.site.tagline, page, ...r, cats: cats(), basePath: '/' });
});

router.get('/category/:slug', (req, res, next) => {
  const cat = db.prepare('SELECT * FROM categories WHERE slug=?').get(req.params.slug);
  if (!cat) return next();
  const page = pageNo(req.query);
  const r = list("WHERE p.status='published' AND p.category_id=?", [cat.id], page);
  res.render('blog/category', { title: cat.name, description: cat.description, cat, page, ...r, cats: cats(), basePath: `/category/${cat.slug}` });
});

router.get('/search', (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 80);
  const page = pageNo(req.query);
  let r = { posts: [], pages: 1, total: 0 };
  if (q) {
    const like = '%' + q.replace(/[%_\\]/g, (m) => '\\' + m) + '%';
    r = list("WHERE p.status='published' AND (p.title LIKE ? ESCAPE '\\' OR p.excerpt LIKE ? ESCAPE '\\' OR p.content LIKE ? ESCAPE '\\')", [like, like, like], page);
  }
  res.render('blog/search', { title: q ? `Search: ${q}` : 'Search', q, page, ...r, cats: cats(), basePath: '/search', noindex: true, qs: q ? `&q=${encodeURIComponent(q)}` : '' });
});

router.get('/:slug', (req, res, next) => {
  const post = db.prepare(`SELECT p.*, c.name AS category_name, c.slug AS category_slug
    FROM posts p LEFT JOIN categories c ON c.id=p.category_id
    WHERE p.slug=? AND p.status='published'`).get(req.params.slug);
  if (!post) return next();
  const related = db.prepare(`${base} WHERE p.status='published' AND p.id != ? AND p.category_id IS ?
    ORDER BY p.created_at DESC LIMIT 3`).all(post.id, post.category_id);
  res.render('blog/post', {
    title: post.meta_title || post.title,
    description: post.meta_description || post.excerpt,
    image: post.cover_image, post, related, cats: cats(), article: true,
  });
});

module.exports = router;
