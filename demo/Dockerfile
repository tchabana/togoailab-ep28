# Démo publique partagée (Render, Hugging Face Spaces...). Pour sa propre copie : npm install && npm start.
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY . .
# l'utilisateur « node » (uid 1000) doit pouvoir écrire le schéma et la base SQLite
RUN mkdir -p data && chown -R node:node /app
USER node
# exposée : jeton d'édition obligatoire, remise à zéro toutes les heures, 100 dossiers au plus
ENV NODE_ENV=production HOST=0.0.0.0 PORT=7860
EXPOSE 7860
CMD ["sh", "-c", "node reinitialiser.js && exec node --disable-warning=ExperimentalWarning server.js"]
