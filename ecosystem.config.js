module.exports = {
  apps: [{
    name: 'instatime',
    script: 'src/server.js',
    instances: 1,                 // SQLite: keep a single process
    env: { NODE_ENV: 'production' },
    max_memory_restart: '300M',
  }],
};
