# The worker as deploy.sh builds it: one bundle with everything it imports inside, so the image installs nothing.
FROM node:24.22.3-alpine
WORKDIR /app
COPY dist/main.mjs ./
USER node
CMD ["node", "main.mjs"]
