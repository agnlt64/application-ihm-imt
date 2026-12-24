FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml ./
RUN mvn -B -q dependency:go-offline
COPY src ./src
# Les tests tournent ici : une image n'est produite que s'ils passent.
RUN mvn -B package

FROM eclipse-temurin:21-jre-alpine
WORKDIR /srv
COPY --from=build /build/target/app.jar app.jar
RUN adduser -S app
USER app
EXPOSE 8004
HEALTHCHECK --interval=10s --timeout=3s --start-period=30s \
    CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8004/health"]
CMD ["java", "-jar", "app.jar"]
