package com.demoshop.pages;

import org.openqa.selenium.By;

public class LoginPage extends BasePage{

    private final By emailInput = By.cssSelector("[data-testid='login-email']");
    private final By passwordInput = By.cssSelector("[data-testid='login-password']");
    private final By signInButton = By.cssSelector("[data-testid='login-submit']");
    private final By errorMessage = By.cssSelector(".error");

    public void loginAs(String username, String password){
        type(emailInput,username);
        type(passwordInput, password);
        click(signInButton);
    }

    public String getErrorMessage(){
        return getText(errorMessage);
    }
}
