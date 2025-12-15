FROM node:20-alpine

WORKDIR /app

# Copy shared library
COPY services/shared ./shared
WORKDIR /app/shared
RUN npm install && npm run build

# Copy auth service
WORKDIR /app/auth-service
COPY services/auth-service/package*.json ./
RUN npm install

COPY services/auth-service .
RUN npm run build

EXPOSE 5001

CMD ["npm", "start"]
