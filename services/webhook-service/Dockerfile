FROM node:20-alpine
WORKDIR /app
COPY services/shared ./shared
WORKDIR /app/shared
RUN npm install && npm run build
WORKDIR /app/webhook-service
COPY services/webhook-service/package*.json ./
RUN npm install
COPY services/webhook-service .
RUN npm run build
EXPOSE 5006
CMD ["npm", "start"]
