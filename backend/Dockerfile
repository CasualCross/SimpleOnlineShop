# syntax=docker/dockerfile:1

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copy csproj and restore dependencies first for layer caching
COPY ["backend.csproj", "./"]
RUN dotnet restore "backend.csproj"

# Copy remaining source files and publish release build
COPY . .
RUN dotnet publish "backend.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

# Create non-root user and grant write access to app directory
RUN useradd -m -u 10001 appuser && chown -R appuser:appuser /app
USER appuser

ENV ASPNETCORE_ENVIRONMENT=Production
ENV DOTNET_EnableDiagnostics=0

COPY --from=build /app/publish .

EXPOSE 8080

# Bind to Render's dynamic PORT (fallback 8080 for local Docker testing)
ENTRYPOINT ["sh", "-c", "exec dotnet backend.dll --urls http://0.0.0.0:${PORT:-8080}"]