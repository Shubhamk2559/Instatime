// Run once:  npm run seed   (does nothing if posts already exist)
require('dotenv').config();
const { db } = require('./db');

if (db.prepare('SELECT COUNT(*) n FROM posts').get().n > 0) {
  console.log('Posts already exist - seed skipped.');
  process.exit(0);
}

const cats = [
  ['Guides', 'guides', 'Step-by-step guides.'],
  ['Explainers', 'explainers', 'Clear answers to common questions.'],
  ['Tips', 'tips', 'Short, practical tips.'],
  ['News', 'news', 'Updates worth knowing about.'],
];
const catId = {};
cats.forEach(([name, slug, d]) => {
  db.prepare('INSERT INTO categories(name,slug,description) VALUES(?,?,?)').run(name, slug, d);
  catId[slug] = db.prepare('SELECT id FROM categories WHERE slug=?').get(slug).id;
});

// SAMPLE structure only. Replace every one of these with your own original articles
// before applying for AdSense (thin or placeholder pages get sites rejected).
const sample = [
  ['Sample article 1', 'sample-article-1', 'guides'], ['Sample article 2', 'sample-article-2', 'guides'],
  ['Sample article 3', 'sample-article-3', 'guides'], ['Sample article 4', 'sample-article-4', 'explainers'],
  ['Sample article 5', 'sample-article-5', 'explainers'], ['Sample article 6', 'sample-article-6', 'explainers'],
  ['Sample article 7', 'sample-article-7', 'tips'], ['Sample article 8', 'sample-article-8', 'tips'],
  ['Sample article 9', 'sample-article-9', 'news'], ['Sample article 10', 'sample-article-10', 'news'],
];
const status = process.env.SEED_STATUS === 'draft' ? 'draft' : 'published';
const ins = db.prepare(`INSERT INTO posts(title,slug,excerpt,content,category_id,tags,meta_title,meta_description,status,created_at,updated_at)
  VALUES(?,?,?,?,?,?,?,?,?,datetime('now', ?),datetime('now', ?))`);
sample.forEach(([title, slug, cat], i) => {
  const off = `-${i} days`;
  ins.run(title, slug, 'Sample excerpt. Replace this with a one or two sentence summary of your own article.',
    `<p>This is a sample article. Replace it with your own original writing.</p><h2>A heading</h2><p>Use headings, short paragraphs and images to make your article easy to read.</p><h3>A smaller heading</h3><p>Aim for 800 to 1500 words of useful content in each article.</p>`,
    catId[cat], 'sample', title, 'Sample meta description. Write your own.', status, off, off);
});
console.log(`Seeded ${cats.length} categories and ${sample.length} sample posts (${status}).`);
