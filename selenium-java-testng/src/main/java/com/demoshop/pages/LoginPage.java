package com.demoshop.pages;

import org.openqa.selenium.By;

public class LoginPage extends BasePage{

    private By emailInput = By.cssSelector("[data-testid='login-email']");
    private By passwordInput = By.cssSelector("[data-testid='login-password']");
    private By signInButton = By.cssSelector("[data-testid='login-submit']");
    private By errorMessage = By.cssSelector(".error");

    public void loginAs(String username, String password){
        type(emailInput,username);
        type(passwordInput, password);
        click(signInButton);
    }

    public String getErrorMessage(){
        return getText(errorMessage);
    }
}
