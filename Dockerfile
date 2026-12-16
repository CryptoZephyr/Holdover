# Holdover backend for Render (free plan). Standard-library Python plus pdftotext.
FROM python:3.13-slim
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils ca-certificates && rm -rf /var/lib/apt/lists/*
RUN useradd --create-home holdover
WORKDIR /app
COPY pipeline/ pipeline/
USER holdover
ENV PYTHONUNBUFFERED=1 PORT=8000
EXPOSE 8000
CMD ["python3", "pipeline/server.py"]
