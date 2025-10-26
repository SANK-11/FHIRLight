let selectedPatientFilePath = '';


const patientFiles = [
    { filepath: './patients/Aaron697_Labadie908_aaa9f0de-a3eb-e820-f39c-e961faa40dfa.json' },
    { filepath: './patients/Kimberlee228_Milagros256_Marks830_ad050946-1ddd-29f7-5181-012074b1ed25.json' },
    { filepath: './patients/Moshe758_Jakubowski832_4274ded6-f901-598e-f1e5-cef8b32217b7.json' },
];

function initializePatientDropdown() {
    const dropdown = document.getElementById('patient-dropdown');

    while (dropdown.options.length > 1) {
        dropdown.remove(1);
    }

    patientFiles.forEach(patient => {
        const option = document.createElement('option');
        option.value = patient.filepath;

        const filepathParts = patient.filepath.split('/');
        const filenameWithExt = filepathParts[filepathParts.length - 1];
        const filename = filenameWithExt.replace('.json', '');

        const formattedName = filename.replace(/_/g, ' ')
            .split(' ')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');

        option.textContent = formattedName;
        dropdown.appendChild(option);
    });

    dropdown.addEventListener('change', function(event) {
        selectedPatientFilePath = event.target.value;
        console.log('Selected patient file path:', selectedPatientFilePath);
        loadPatientData(selectedPatientFilePath);
    });

    if (patientFiles.length > 0) {
        dropdown.selectedIndex = 1; 
        dropdown.dispatchEvent(new Event('change'));
    }
}

function loadPatientData(filepath) {
    
    fetch(filepath)
        .then(response => {
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            return response.json();
        })
        .then(data => {
            displayPatientData(data);
        })
        .catch(error => {
            console.error('Error loading patient data:', error);
            document.getElementById('patient-info-container').innerHTML = 
                `<div class="error-message">Error loading patient data. Please try again.</div>`;
        });
}

function displayPatientData(patientData) {
    const container = document.getElementById('patient-info-container');
    
    let patient = patientData;
    
    if (patientData.resourceType === 'Bundle' && patientData.entry && patientData.entry.length > 0) {
        const patientEntry = patientData.entry.find(entry => 
            entry.resource && entry.resource.resourceType === 'Patient'
        );
        
        if (patientEntry && patientEntry.resource) {
            patient = patientEntry.resource;
        }
    }
    
    let firstName = '';
    let additionalNames = [];
    let familyName = '';
    let prefix = '';

    if (patient.name && patient.name.length > 0) {
        const officialName = patient.name.find(name => name.use === 'official') || patient.name[0];
        
        if (officialName.given && officialName.given.length > 0) {
            firstName = officialName.given[0];
            if (officialName.given.length > 1) {
                additionalNames = officialName.given.slice(1);
            }
        }
        
        familyName = officialName.family || '';
        prefix = officialName.prefix ? officialName.prefix[0] || '' : '';
    }
    
    const firstLetter = firstName ? firstName.charAt(0) : (familyName ? familyName.charAt(0) : 'P');
    
    const fullName = [
        prefix,
        firstName,
        ...additionalNames,
        familyName
    ].filter(Boolean).join(' ');
    
    const gender = patient.gender || 'Unknown';
    const birthDate = patient.birthDate || 'Unknown';
    const id = patient.id || 'Unknown';
    
    let age = 'Unknown';
    if (birthDate !== 'Unknown') {
        const today = new Date();
        const birthDateObj = new Date(birthDate);
        
        let calculatedAge = today.getFullYear() - birthDateObj.getFullYear();
        const monthDifference = today.getMonth() - birthDateObj.getMonth();
        
        if (monthDifference < 0 || (monthDifference === 0 && today.getDate() < birthDateObj.getDate())) {
            calculatedAge--;
        }
        
        age = calculatedAge;
    }
    
    let race = 'Unknown';
    let ethnicity = 'Unknown';
    
    if (patient.extension) {
        const raceExt = patient.extension.find(ext => 
            ext.url === 'http://hl7.org/fhir/us/core/StructureDefinition/us-core-race'
        );
        
        if (raceExt && raceExt.extension) {
            const raceTextExt = raceExt.extension.find(ext => ext.url === 'text');
            if (raceTextExt && raceTextExt.valueString) {
                race = raceTextExt.valueString;
            }
        }
        
        const ethnicityExt = patient.extension.find(ext => 
            ext.url === 'http://hl7.org/fhir/us/core/StructureDefinition/us-core-ethnicity'
        );
        
        if (ethnicityExt && ethnicityExt.extension) {
            const ethnicityTextExt = ethnicityExt.extension.find(ext => ext.url === 'text');
            if (ethnicityTextExt && ethnicityTextExt.valueString) {
                ethnicity = ethnicityTextExt.valueString;
            }
        }
    }
    
    let html = `
        <div class="patient-details">
            <div class="patient-header" style="grid-column: 1 / -1;">
                <div class="patient-avatar">${firstLetter}</div>
                <div class="patient-info">
                    <h2 class="patient-name">${fullName}</h2>
                    <p class="patient-subtitle">${id}</p>
                </div>
            </div>
            
            <div class="detail-card">
                <h3>Demographics</h3>
                <p><strong>Gender:</strong> ${gender}</p>
                <p><strong>Birth Date:</strong> ${birthDate}</p>
                <p><strong>Age:</strong> ${age !== 'Unknown' ? `${age} years` : 'Unknown'}</p>
                <p><strong>Race:</strong> ${race}</p>
                <p><strong>Ethnicity:</strong> ${ethnicity}</p>
            </div>
            
            <div class="detail-card">
                <h3>Contact Information</h3>
                <p><strong>First Name:</strong> ${firstName}</p>
                ${additionalNames.length > 0 ? `<p><strong>Middle Name(s):</strong> ${additionalNames.join(' ')}</p>` : ''}
                <p><strong>Family Name:</strong> ${familyName}</p>
            </div>
        </div>
    `;
    
    let detailsContainer = container.querySelector('.patient-details-container');
    if (!detailsContainer) {
        detailsContainer = document.createElement('div');
        detailsContainer.className = 'patient-details-container';
        container.appendChild(detailsContainer);
    }
    
    detailsContainer.innerHTML = html;
}

document.addEventListener('DOMContentLoaded', function() {
    initializePatientDropdown();
    const globalBtn = document.getElementById('global-view-btn');
    if (globalBtn) {
        globalBtn.onclick = function() {
            window.location.href = 'global/global.html';
        };
    }
    const patientBtn = document.getElementById('patient-view-btn');
    if (patientBtn) {
        patientBtn.onclick = function() {
            window.location.href = './main.html';
        };
    }
});


