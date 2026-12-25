package com.demoshop.driver;

import com.demoshop.config.ConfigManager;
import org.openqa.selenium.WebDriver;
import org.testng.Assert;
import org.testng.annotations.Test;

public class DriverFactoryTest {
    @Test
    public void openBrowsers(){
        WebDriver driver = null;
        try{
            driver = DriverFactory.createDriver();
            driver.get(ConfigManager.getBaseURL());
            Assert.assertEquals(driver.getCurrentUrl().startsWith(ConfigManager.getBaseURL()), true);
        }
        finally{
            if(driver!=null){
                driver.quit();
            }
        }
    }
}
