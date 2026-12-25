package com.demoshop.pages;

import com.demoshop.components.HeaderComponent;
import org.openqa.selenium.By;
import org.openqa.selenium.support.ui.ExpectedConditions;

public class ProductsPage extends BasePage{

    private final By heading = By.tagName("h1");

    public ProductsPage(){
        wait.until(ExpectedConditions.textToBe(heading, "Products"));
    }

    public String getHeading(){
        return getText(heading);
    }
    public HeaderComponent getHeader(){
        return new HeaderComponent();
    }
}
