package com.demoshop.config;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.Properties;

public final class ConfigManager {

    private static final Properties PROPS = load();

    private ConfigManager() { }

    private static Properties load() {
        String env = System.getProperty("env", "qa");
        String path = "config/" + env + ".properties";
        Properties props = new Properties();
        try (InputStream in = ConfigManager.class.getClassLoader().getResourceAsStream(path)) {
            if(in == null){
                throw new IllegalArgumentException("File is not found at - " + path);
            } else {
                props.load(in);
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return props;
    }

    public static String get(String key) {
        String value = System.getProperty(key) != null ? System.getProperty(key) : PROPS.getProperty(key);
        if(value == null){
            throw new IllegalArgumentException("Value not found for the key " + key);
        } else {
            return value;
        }
    }

    public static String getBaseURL() {
        return get("base.url");
    }

    public static String getSecret(String name){
        String value = System.getenv(name);
        if (value == null || value.isBlank()){
            throw new IllegalStateException("No value found for the Environment Variable " + name);
        } else {
            return value;
        }
    }

    public static String getEnvironment(){
        return System.getProperty("env", "qa");
    }
}