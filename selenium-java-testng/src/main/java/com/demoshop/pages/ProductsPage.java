package com.demoshop.pages;

import org.openqa.selenium.By;

public class ProductsPage extends BasePage{

    private final By heading = By.tagName("h1");
    public ProductsPage() {
        super("/products");
    }

    public String getHeading(){
        return getText(heading);
    }
}
