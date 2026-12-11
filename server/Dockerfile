FROM node:22-alpine
WORKDIR /app
COPY server/comments.mjs server/photos.mjs server/map-edits.mjs server/models.mjs server/
COPY public/data/world.json public/data/world.json
ENV NODE_ENV=production PORT=8787 COMMENTS_DB_PATH=/data/comments.sqlite
EXPOSE 8787
CMD ["node", "server/comments.mjs"]
