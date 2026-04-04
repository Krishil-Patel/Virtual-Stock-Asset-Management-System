package com.treasurylens.entities.settings;

import com.treasurylens.entities.user.User;

import com.treasurylens.entities.base.AuditableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(
        name = "user_settings",
        uniqueConstraints = @UniqueConstraint(name = "uk_user_settings_user_id", columnNames = "user_id"),
        indexes = @Index(name = "idx_user_settings_user_id", columnList = "user_id")
)
public class UserSettings extends AuditableEntity {

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "timezone", nullable = false, length = 64)
    private String timezone = "UTC";

    @Column(name = "display_currency", nullable = false, length = 8)
    private String displayCurrency = "USD";

    @Column(name = "email_notifications_enabled", nullable = false)
    private boolean emailNotificationsEnabled = true;

    @Column(name = "push_notifications_enabled", nullable = false)
    private boolean pushNotificationsEnabled = false;

    @Column(name = "alert_digest_enabled", nullable = false)
    private boolean alertDigestEnabled = true;
}
