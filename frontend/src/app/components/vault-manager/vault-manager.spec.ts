import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VaultManager } from './vault-manager';

describe('VaultManager', () => {
  let component: VaultManager;
  let fixture: ComponentFixture<VaultManager>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VaultManager],
    }).compileComponents();

    fixture = TestBed.createComponent(VaultManager);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
