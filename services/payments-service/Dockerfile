FROM node:20-alpine

WORKDIR /app

# Copy shared library
COPY services/shared ./shared
WORKDIR /app/shared
RUN npm install && npm run build

# Copy payments service
WORKDIR /app/payments-service
COPY services/payments-service/package*.json ./
RUN npm install

COPY services/payments-service .
RUN npm run build

EXPOSE 5002

CMD ["npm", "start"]
