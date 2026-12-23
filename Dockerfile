FROM node:22-slim
ENV NODE_ENV=production DATA_DIR=/data PORT=8080
WORKDIR /app
COPY server/package.json server/
COPY server/src server/src
COPY public public
# v153: определения опросов для команды survey-seed (файлы с промокодами codes-*.txt сюда не попадают — см. .dockerignore)
COPY deploy/surveys deploy/surveys
# v35: KaTeX (формулы) — скачиваем на сервер при сборке, чтобы не зависеть от доступности CDN; не вышло — страница возьмёт с CDN
RUN node -e "const fs=require('fs');const B='https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.19.0/';(async()=>{for(const f of ['katex.min.js','contrib/auto-render.min.js']){try{const r=await fetch(B+f);if(!r.ok)throw new Error(r.status);fs.mkdirSync('public/vendor/katex/contrib',{recursive:true});fs.writeFileSync('public/vendor/katex/'+f,await r.text());console.log('KaTeX: '+f)}catch(e){console.log('KaTeX не скачался ('+e.message+'), формулы будут грузиться с CDN: '+f)}}})()"
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 8080
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:8080/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
WORKDIR /app/server
CMD ["node", "--disable-warning=ExperimentalWarning", "src/server.js"]
