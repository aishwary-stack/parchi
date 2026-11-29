FROM node:24-alpine
WORKDIR /app
COPY package.json start.js export-html.js ./
COPY src ./src
COPY drizzle ./drizzle
RUN mkdir -p /data && chown node:node /data
USER node
ENV PORT=3000 PARCHI_HOST=0.0.0.0 PARCHI_DATA_DIR=/data
EXPOSE 3000
CMD ["node","start.js"]
