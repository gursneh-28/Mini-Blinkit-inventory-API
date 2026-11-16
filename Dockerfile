
FROM node:22-alpine

# Set the working directory
WORKDIR /app

# Copy package files first for better Docker layer caching
COPY server/package*.json ./

# Install only production dependencies
RUN npm ci --omit=dev --no-audit --no-fund

# Copy backend application files
COPY --chown=node:node server/ ./

# Configure production environment
ENV NODE_ENV=production
ENV PORT=3000

# Application port
EXPOSE 3000

# Run the application as a non-root user
USER node

# Check whether the API is healthy
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Start the API
CMD ["node", "index.js"]