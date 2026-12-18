FROM node:24-bookworm-slim
WORKDIR /srv/ourworld
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-fund --no-audit && mkdir /state && chown node:node /state
COPY public/ public/
COPY shared/ shared/
COPY server/ server/
ENV HOST=0.0.0.0 PORT=8787 DATA_DIR=/state
USER node
EXPOSE 8787
CMD ["node","server/index.js"]
