# Build: mvn -f backend/pom.xml package -DskipTests
# Run:  docker run -p 8080:8080 --env-file .env treasurylens-backend
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY target/treasurylens-backend-*.jar /app/app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
