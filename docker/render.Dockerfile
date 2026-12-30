# The API on Render. Nothing is built again: it is the image the pipeline has tested, scanned and
# published. The pipeline writes the tag and the commit into these two lines on the `deploy` branch.
FROM ghcr.io/star-anonymus/medifind-migrator:47abbd9
ENV GIT_SHA=47abbd90e1ae5d12411d9bfe05c862702d98797d

# The free plan has no separate step before a deployment, so the database is prepared at start-up.
# All three steps can be repeated safely. Demo data is optional and must not stop the API.
CMD ["sh", "-c", "node node_modules/prisma/build/index.js migrate deploy && node dist/prisma/seed.js && (node dist/prisma/seed_demo.js || echo 'demo data skipped') && exec node dist/src/server.js"]
