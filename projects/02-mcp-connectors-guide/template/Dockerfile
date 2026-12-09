FROM python:3.12-slim

# No correr como root dentro del contenedor.
RUN useradd --create-home --uid 10001 app
WORKDIR /app

COPY pyproject.toml README.md ./
COPY src ./src
RUN pip install --no-cache-dir .

USER app
ENV PORT=8000
EXPOSE 8000

# Las claves llegan como variables de entorno de la plataforma de despliegue, nunca dentro de la imagen.
CMD ["python", "-m", "crm_mcp"]
