FROM node:20-alpine
WORKDIR /app
COPY services/shared ./shared
WORKDIR /app/shared
RUN npm install && npm run build
WORKDIR /app/refunds-service
COPY services/refunds-service/package*.json ./
RUN npm install
COPY services/refunds-service .
RUN npm run build
EXPOSE 5003
CMD ["npm", "start"]
